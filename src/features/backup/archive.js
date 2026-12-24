import { equal } from "../../services/database/equal";

const format = "wealthtracker-profile-v1";
const tag = "$wealthTrackerTimestamp";
const groups = ["assets", "liabilities", "incomes", "expenses", "goals", "snapshots"];
export const fileLimit = 8 * 1024 * 1024;

function reject() {
  throw Error("Unsupported backup data");
}

// JSON.stringify silently drops unsupported values and changes non-finite
// amounts. Reject them before encoding, including in legacy metadata.
function convert(value, decode, depth = 0) {
  if (depth > 24) reject();
  if (value === null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || Object.is(value, -0) ||
        (Number.isInteger(value) && !Number.isSafeInteger(value))) reject();
    return value;
  }
  if (Array.isArray(value)) return value.map(item => convert(item, decode, depth + 1));
  if (!value || typeof value !== "object") reject();
  if (!decode && typeof value.toMillis === "function" && typeof value.toDate === "function") {
    return { [tag]: [value.seconds, value.nanoseconds] };
  }
  if (Object.getPrototypeOf(value) !== Object.prototype) reject();
  if (Object.hasOwn(value, tag)) {
    if (!decode || Object.keys(value).length !== 1 || !Array.isArray(value[tag]) || value[tag].length !== 2) reject();
    const [seconds, nanos] = value[tag];
    if (!Number.isSafeInteger(seconds) || seconds < -62135596800 || seconds > 253402300799 ||
        !Number.isInteger(nanos) || nanos < 0 || nanos > 999999999) reject();
    return decode(seconds, nanos);
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, convert(item, decode, depth + 1)]));
}

function checkProfile(data) {
  if (!data || Object.getPrototypeOf(data) !== Object.prototype || !Object.keys(data).length) reject();
  for (const key of groups) {
    if (Object.hasOwn(data, key) && !Array.isArray(data[key])) reject();
  }
}

export function makeBackup(owner, profile, now = new Date()) {
  if (typeof owner !== "string" || !owner) reject();
  checkProfile(profile);
  const data = convert(profile);
  const text = JSON.stringify({ format, owner, exportedAt: now.toISOString(), data });
  const file = new Blob([text], { type: "application/json" });
  if (file.size > fileLimit) reject();
  return { owner, data, file };
}

// No database writes. Only emulator tests turn the markers back into SDK values.
export function readBackup(text, owner, timestamp = (seconds, nanos) => ({ [tag]: [seconds, nanos] })) {
  const archive = JSON.parse(text);
  if (!owner || archive?.format !== format || archive.owner !== owner ||
      typeof archive.exportedAt !== "string" || new Date(archive.exportedAt).toISOString() !== archive.exportedAt) reject();
  checkProfile(archive.data);
  if (Object.hasOwn(archive.data, tag)) reject();
  return convert(archive.data, timestamp);
}

export function compareBackup(text, prepared) {
  const data = readBackup(text, prepared.owner);
  const rows = groups.map(key => ({
    key, saved: data[key]?.length ?? 0, current: prepared.data[key]?.length ?? 0,
    same: equal(data[key], prepared.data[key]),
  }));
  return { rows, same: equal(data, prepared.data) };
}
