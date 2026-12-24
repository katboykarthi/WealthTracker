import { checkImportCapacity, documentLimit, profileSize } from "./capacity";

const path = "wealthtrackerUsers/test";
const base = profileSize(path, {});

test("document path, UTF-8 names, numbers, arrays, nested maps and timestamps are included", () => {
  expect(base).toBe(19 + 5 + 16 + 32);
  expect(profileSize(path, { "₹": ["é", "💰", { n: 1 }, false, null] })).toBe(base + 4 + 3 + 5 + 32 + 2 + 8 + 2);
  expect(profileSize(path, { at: new Date() })).toBe(profileSize(path, { at: { toMillis: () => 0 } }));
  expect(profileSize(path, { at: new Date() })).toBe(base + 3 + 8);
});

test("preflight includes unrelated fields, replaces updated arrays and allows the exact boundary", () => {
  const previous = { legacy: "x", assets: ["previous"], goals: [{ target: 4 }] };
  const patch = { assets: ["new"] };
  const bytes = checkImportCapacity(path, previous, patch);
  expect(bytes).toBe(profileSize(path, { ...previous, assets: ["new"], updatedAt: new Date() }));
  const full = { ...previous, legacy: "x".repeat(documentLimit - bytes + 1) };
  expect(checkImportCapacity(path, full, patch)).toBe(documentLimit);
  expect(() => checkImportCapacity(path, full, { assets: ["new!"] })).toThrow(expect.objectContaining({
    code: "tracker-capacity", bytes: documentLimit + 1,
  }));
  expect(previous.assets).toEqual(["previous"]);
});
