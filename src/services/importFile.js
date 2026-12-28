import { parseImportFile } from "./parseImportFile";

export { csvRows } from "./parseImportFile";

export async function readInWorker(worker, file) {
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error("Import timed out")), 60000);
      worker.onmessage = ({ data }) => {
        if (Array.isArray(data?.rows)) resolve(data);
        else reject(Error("Cannot parse import file"));
      };
      worker.onerror = worker.onmessageerror = () =>
        reject(Object.assign(Error("Import worker unavailable"), { name: "ChunkLoadError" }));
      worker.postMessage(file);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}

export async function readImportFile(file) {
  if (file.size > 10 * 1024 * 1024) throw Error("File too large");
  if (typeof Worker === "undefined") return parseImportFile(file);
  const { createFileWorker } = await import("./fileWorker");
  return readInWorker(createFileWorker(), file);
}
