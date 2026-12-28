import { parseImportFile } from "./parseImportFile";
import { ImportFileError, maxImportBytes } from "./importErrors";

export { csvRows } from "./parseImportFile";

// Some download links give a zipped statement or PDF a .csv suffix.
export async function identifyImport(file) {
  if (file.size > maxImportBytes) throw new ImportFileError("large");
  if (!file.size) throw new ImportFileError("empty");
  if (!/\.[tc]sv$/i.test(file.name)) return file;
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const starts = (...bytes) => bytes.every((byte, i) => header[i] === byte);
  const type = starts(0x50, 0x4b, 3, 4) ? "zip" : starts(0x25, 0x50, 0x44, 0x46, 0x2d) ? "pdf"
    : starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1) ? "xls" : null;
  return type ? new File([file], "import." + type) : file;
}

export async function readInWorker(worker, file, password) {
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new ImportFileError("timeout")), 60000);
      worker.onmessage = ({ data }) => {
        if (Array.isArray(data?.rows)) resolve(data);
        else reject(new ImportFileError(data?.code));
      };
      worker.onerror = worker.onmessageerror = () =>
        reject(Object.assign(Error("Import worker unavailable"), { name: "ChunkLoadError" }));
      worker.postMessage(password ? { file, password } : file);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}

export async function readImportFile(file, password) {
  if (file.size > maxImportBytes) throw new ImportFileError("large");
  if (typeof Worker === "undefined") return parseImportFile(file, password);
  const { createFileWorker } = await import("./fileWorker");
  return readInWorker(createFileWorker(), file, password);
}
