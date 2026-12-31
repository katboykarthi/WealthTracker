const CACHE_PREFIX = "wealthtracker.cache.v1.";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const memoryCache = new Map();

function keyFor(uid) {
  return typeof uid === "string" && uid.trim() ? `${CACHE_PREFIX}${uid.trim()}` : null;
}

function isFresh(entry, now = Date.now()) {
  return Boolean(
    entry &&
    typeof entry === "object" &&
    typeof entry.cachedAt === "number" &&
    entry.cachedAt <= now &&
    now - entry.cachedAt <= CACHE_TTL_MS &&
    entry.data &&
    typeof entry.data === "object"
  );
}

/**
 * Reads a user-scoped, read-only tracker snapshot from memory or localStorage.
 * Never throws on unavailable/corrupt storage and never serves expired entries.
 */
export function readCachedTracker(uid, now = Date.now()) {
  const key = keyFor(uid);
  if (!key) return null;

  const mem = memoryCache.get(key);
  if (isFresh(mem, now)) return mem;
  if (mem) memoryCache.delete(key);

  try {
    const raw = window.localStorage?.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!isFresh(parsed, now)) {
      window.localStorage?.removeItem(key);
      return null;
    }
    memoryCache.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Stores a confirmed Firestore snapshot strictly for faster subsequent reads.
 * Never call after failed reads or with unconfirmed optimistic state.
 */
export function writeCachedTracker(uid, data, now = Date.now()) {
  const key = keyFor(uid);
  if (!key || !data || typeof data !== "object") return false;
  const entry = { cachedAt: now, data };
  memoryCache.set(key, entry);
  try {
    window.localStorage?.setItem(key, JSON.stringify(entry));
    return true;
  } catch {
    return false;
  }
}

/**
 * Clears cached financial data for a signed-out user (or all users when omitted).
 */
export function clearCachedTracker(uid) {
  if (uid) {
    const key = keyFor(uid);
    if (!key) return;
    memoryCache.delete(key);
    try {
      window.localStorage?.removeItem(key);
    } catch {
      // Ignore storage errors during sign-out cleanup.
    }
    return;
  }

  memoryCache.clear();
  try {
    const storage = window.localStorage;
    if (!storage) return;
    const toDelete = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k?.startsWith(CACHE_PREFIX)) toDelete.push(k);
    }
    for (const k of toDelete) storage.removeItem(k);
  } catch {
    // Ignore storage errors.
  }
}
