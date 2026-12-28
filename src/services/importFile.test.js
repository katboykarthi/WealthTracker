import { readImportFile, readInWorker } from "./importFile";

const file = { name: "sample.csv" };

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
