import { parseImportFile } from "./parseImportFile";
import { ImportFileError } from "./importErrors";

self.onmessage = async ({ data }) => {
  try {
    self.postMessage(await parseImportFile(data.file ?? data, data.password));
  } catch (error) {
    self.postMessage({ failed: true, code: error instanceof ImportFileError ? error.code : "unknown" });
  }
};
