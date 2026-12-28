export function createFileWorker() {
  return new Worker(new URL("./import.worker.js", import.meta.url), { type: "module" });
}
