import { identifyImport, readImportFile, readInWorker } from "./importFile";

const file = { name: "sample.csv" };

test.each([
  [[0x50, 0x4b, 3, 4], "zip"],
  [[0x25, 0x50, 0x44, 0x46, 0x2d], "pdf"],
  [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], "xls"],
])("identify a wrapped CSV before treating its bytes as text (%s)", async (bytes, suffix) => {
  const input = { ...file, size: bytes.length, slice: () => ({ arrayBuffer: async () => Uint8Array.from(bytes).buffer }) };
  await expect(identifyImport(input)).resolves.toMatchObject({ name: "import." + suffix });
});

test("ordinary CSV, empty files and binary input do not request a password", async () => {
  const input = { ...file, size: 5, slice: () => ({ arrayBuffer: async () => Uint8Array.of(65, 44, 66).buffer }) };
  await expect(identifyImport(input)).resolves.toBe(input);
  await expect(identifyImport({ ...file, size: 0 })).rejects.toMatchObject({ code: "empty" });
  await expect(readImportFile({ ...file, text: async () => "A\0B" })).rejects.toMatchObject({ code: "text" });
});

test("pass a password only to the current worker and never display parser details", async () => {
  const worker = { postMessage: jest.fn(), terminate: jest.fn() };
  const result = readInWorker(worker, file, "synthetic test");
  expect(worker.postMessage).toHaveBeenCalledWith({ file, password: "synthetic test" });
  worker.onmessage({ data: { failed: true, code: "incorrect", message: "synthetic test" } });
  await expect(result).rejects.toMatchObject({ code: "incorrect", message: expect.stringMatching(/Try again/) });
  expect(worker.terminate).toHaveBeenCalledTimes(1);
});

test("reject an unrecognized worker error without displaying its contents", async () => {
  const worker = { postMessage: jest.fn(), terminate: jest.fn() };
  const result = readInWorker(worker, file);
  worker.onmessage({ data: { failed: true, code: "private description" } });
  await expect(result).rejects.toMatchObject({ code: "unknown", message: expect.not.stringContaining("private") });
});

test("workbook password prompts distinguish retry from unsupported protection", async () => {
  const reader = jest.spyOn(require("xlsx"), "read");
  const workbook = { name: "test.xls", arrayBuffer: async () => new ArrayBuffer(4) };
  try {
    reader.mockImplementation((_, { password }) => {
      if (!password || password === "unsupported") throw Error("File is password-protected");
      if (password !== "synthetic test") throw Error("Password is incorrect");
      return { SheetNames: ["Demo"], Sheets: { Demo: { "!ref": "A1", A1: { t: "s", v: "Date" } } } };
    });
    await expect(readImportFile(workbook)).rejects.toMatchObject({ code: "password" });
    await expect(readImportFile(workbook, "wrong")).rejects.toMatchObject({ code: "incorrect" });
    await expect(readImportFile(workbook, "unsupported")).rejects.toMatchObject({ code: "protection" });
    await expect(readImportFile(workbook, "synthetic test")).resolves.toMatchObject({ rows: [["Date"]] });
  } finally { reader.mockRestore(); }
});

test("one worker per import returns the date system and terminates", async () => {
  const worker = { postMessage: jest.fn(), terminate: jest.fn() };
  const result = readInWorker(worker, file);
  expect(worker.postMessage).toHaveBeenCalledWith(file);
  const data = { rows: [["Date"], [123]], date1904: true };
  worker.onmessage({ data });
  await expect(result).resolves.toEqual(data);
  expect(worker.terminate).toHaveBeenCalledTimes(1);
});

test.each(["onerror", "onmessageerror", "onmessage"])("terminate on worker %s without leaking file contents", async event => {
  const worker = { postMessage: jest.fn(), terminate: jest.fn() };
  const result = readInWorker(worker, file);
  worker[event]({ data: { failed: true }, message: "sensitive" });
  await expect(result).rejects.toThrow(/worker unavailable|Cannot parse/);
  expect(worker.terminate).toHaveBeenCalledTimes(1);
});

test("stop an unresponsive import without retrying it on the main thread", async () => {
  jest.useFakeTimers();
  try {
    const worker = { postMessage: jest.fn(), terminate: jest.fn() };
    const result = readInWorker(worker, file);
    jest.advanceTimersByTime(60000);
    await expect(result).rejects.toThrow(/timed out/);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  } finally { jest.useRealTimers(); }
});

test("reject oversized files before reading them", async () => {
  const text = jest.fn();
  await expect(readImportFile({ ...file, size: 10485761, text })).rejects.toThrow("File too large");
  expect(text).not.toHaveBeenCalled();
});
