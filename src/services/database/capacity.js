// Storage estimate for a standard Firestore profile, including map overhead.
// https://firebase.google.com/docs/firestore/storage-size
export const documentLimit = 1024 * 1024;

function stringSize(text) {
  let size = 1;
  for (const character of text) {
    const point = character.codePointAt(0);
    size += point < 128 ? 1 : point < 2048 ? 2 : point < 65536 ? 3 : 4;
  }
  return size;
}

function nameSize(path) {
  return path.split("/").reduce((size, segment) => size + stringSize(segment), 16);
}

function valueSize(value) {
  if (value === null || typeof value === "boolean") return 1;
  if (typeof value === "number" || value instanceof Date || typeof value?.toMillis === "function") return 8;
  if (typeof value === "string") return stringSize(value);
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + valueSize(item), 0);
  if (typeof value?.toUint8Array === "function") return value.toUint8Array().byteLength;
  if (value?.type === "document" && typeof value.isEqual === "function") return nameSize(value.path);
  if (typeof value?.isEqual === "function" && typeof value.latitude === "number") return 16;
  if (typeof value !== "object") throw Error("Unsupported profile value");
  let sum = 32;
  for (const key of Object.keys(value)) sum += stringSize(key) + valueSize(value[key]);
  return sum;
}

export function profileSize(path, data) {
  return nameSize(path) + valueSize(data);
}

export function checkImportCapacity(path, saved, patch) {
  // Keep unknown fields in the estimate. A server timestamp occupies 8 bytes.
  const bytes = profileSize(path, { ...saved, ...patch, updatedAt: new Date() });
  if (bytes > documentLimit) {
    throw Object.assign(Error("Import exceeds profile capacity"), { code: "tracker-capacity", bytes });
  }
  return bytes;
}
